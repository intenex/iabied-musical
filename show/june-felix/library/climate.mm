// Store the native density, turbulence and occlusion fields. Cycles
// evaluates this atmosphere for every new camera position and time.
#define JF_CURTAIN 1
#include "../render.hpp"
#include <filesystem>
#include <fstream>

namespace fs=std::filesystem;
using namespace jf;

void store(id<MTLCommandQueue> queue,id<MTLTexture> field,const fs::path& file,size_t pixel){
    size_t row=field.width*pixel, stride=(row+255)&~size_t(255);
    size_t plane=stride*field.height;
    auto result=[queue.device newBufferWithLength:plane*field.depth options:MTLResourceStorageModeShared];
    check(result,nil);
    auto cmd=[queue commandBuffer];
    auto blit=[cmd blitCommandEncoder];
    [blit copyFromTexture:field sourceSlice:0 sourceLevel:0 sourceOrigin:MTLOriginMake(0,0,0)
               sourceSize:MTLSizeMake(field.width,field.height,field.depth)
                 toBuffer:result destinationOffset:0 destinationBytesPerRow:stride destinationBytesPerImage:plane];
    [blit endEncoding];
    [cmd commit];[cmd waitUntilCompleted];
    if(cmd.status!=MTLCommandBufferStatusCompleted)check(nil,cmd.error);
    std::ofstream out(file,std::ios::binary);
    auto data=static_cast<const char*>(result.contents);
    for(size_t i=0;i<field.height*field.depth;++i)out.write(data+i*stride,row);
    out.close();
    if(!out)throw std::runtime_error("Cannot write "+file.string());
    fprintf(stderr,"%s  %zux%zux%zu\n",file.filename().c_str(),size_t(field.width),size_t(field.height),size_t(field.depth));
}

int main(int argc,char** argv){
    @autoreleasepool{
        try{
            if(argc!=2)throw std::runtime_error("usage: climate folder");
            fs::path root=argv[1];
            Renderer device(16,16,32);
            auto cmd=[device.queue commandBuffer];
            auto& sky=device.street.weather;
            sky.scatter(device,cmd);
            [cmd commit];[cmd waitUntilCompleted];
            if(cmd.status!=MTLCommandBufferStatusCompleted)check(nil,cmd.error);
            store(device.queue,sky.cells,root/"cells.rgba",4);
            store(device.queue,sky.climate,root/"cloud.rgba16",8);
        }catch(const std::exception& e){
            fprintf(stderr,"%s\n",e.what());return 1;
        }
    }
}
