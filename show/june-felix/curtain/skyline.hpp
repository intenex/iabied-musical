#pragma once
#include "waterfront.hpp"

namespace jf::curtain {
// Details are in the local frame of each riverside block. Heights and
// bay counts follow the facade. A balcony never crosses a corner or
// hangs at a different height from the room it serves.
struct Skyline : Waterfront {
    using Waterfront::Waterfront;
    Paint brassRail{0xd7a067,BRASS},blueRoof{0x3a5258,STEEL},cedar{0x784339,WOOD},
        blueStone{0x6c7180,WALL},slate{0x3f414c,TILE},apricot{0xeac18d,WALL};
    void rail(float width,Paint trim,int stride=2){
        int n=std::max(1,int(roundf(width/stride)));
        for(int j=0;j<=n;j++){
            float x=width*(float(j)/n-.5f);
            box({x,.52f,0},{.068f,1.112f,.069f},0,trim);
        }
        box({0,1.044f,0},{width+.092f,.093f,.103f},0,trim);
        box({0,.421f,0},{width+.041f,.421f,.111f},0,blueRoof);
    }
    void deco(float span,float h,Paint face,float tint){
        int n=std::max(1,int(roundf(span/2.72f)));
        float w=span/n;
        for(int i=1;i<n;++i){
            float x=w*(i-.5f*n);
            if(std::abs(x)>span*.443f)continue;
            float weight=1-sat(2*fabsf(x)/span);
            float reach=.28f+.451f*weight;
            float over=.369f+1.78f*weight*weight;
            box({x,(h+over)*.5f,reach*.28f},{.233f*w,h+over,reach},0,face.tint(1.117f));
            box({x,h+over-.74f,reach*.853f},{.092f*w,2.281f,.174f},0,brassRail);
            box({x,h+over+.013f,reach*.326f},{.268f*w,.241f,reach+.21f},0,coping);
        }
        for(float s:{-1.f,1.f}){
            float x=s*(span*.5f-.787f);
            box({x,h-.778f,.175f},{1.65f,3.871f,1.84f},0,face);
            box({x,h+.71f,.175f},{1.694f,.17f,1.945f},0,bronze);
            box({x,h+1.279f,.175f},{.975f,.616f,1.26f},0,face.tint(1.31f));
        }
        box({0,h-1.417f,.432f},{span,.29f,.628f},0,tint<.58f?patina:bronze);
        box({0,h-.94f,.466f},{span,.121f,.419f},0,blueStone);
    }
    void facework(float y,float h,float w,float d,Paint body,int style,float key,int level,bool landmark){
        bool metal=style>=2;
        int floors=std::max(1,int(roundf(h/(metal?3.89f:3.21f))));
        float pitch=h/floors;
        for(int k=0;k<4;k++){
            Scope side(g,Frame{{0,y,0}}.turn(Y,k*pi*.5f));
            float span=k%2?d:w;
            float depth=k%2?w:d;
            Scope ground(g,Frame{{0,0,depth*.5f}});
            float tone=key-floorf(key);
            if(style==1){
                deco(span,h,body,tone);
            }else if(metal){
                int panes=std::max(1,int(roundf(span/1.68f)));
                float section=span/panes;
                Paint trim=tone>.597f?zinc:green;
                for(int j=1;j<panes;j+=style==2?3:4){
                    float x=section*(j-.5f*panes);
                    box({x,h*.5f,.146f},{.21f,h,.524f},0,trim);
                    if(landmark)box({x,h*.5f,.413f},{.143f,h,.106f},0,alloy);
                }
                int skip=style==2?6:4;
                for(int i=floors-skip;i>0;i-=skip){
                    box({0,i*pitch,.107f},{span+.807f,.788f,.917f},0,blueStone);
                    box({0,i*pitch+.31f,.58f},{span+.927f,.129f,.169f},0,alloy);
                }
                if(landmark||level){
                    box({0,h-.936f,.148f},{span+.919f,1.126f,.957f},0,wire);
                    box({0,h-.529f,.516f},{span+1.283f,.184f,.514f},0,zinc);
                    box({0,h-.082f,.627f},{span+1.684f,.469f,.487f},0,alloy);
                    Scope at(g,Frame{{0,h+.225f,.079f}});
                    rail(span,green,3);
                }
            }else{
                int n=std::max(1,int(roundf(span/2.72f)));
                float step=span/n;
                if(tone<.616f&&floors>4&&k!=2){
                    int row=tone>.24f?1:2;
                    int i=(n-row)/2;
                    float x=(i+.5f*row-.5f*n)*step;
                    float width=step*row;
                    Paint trim=tone>.27f?wire:green;
                    for(int j=2;j<floors;j++){
                        Scope at(g,Frame{{x,pitch*j+.061f,1.164f}});
                        box({0,-.113f,-.633f},{width+.314f,.277f,1.579f},0,flint);
                        rail(width,trim);
                        for(float s:{-1.f,1.f}){
                            box({s*width*.5f,1.016f,-.586f},{.087f,.104f,1.253f},0,trim);
                            g.rod({s*width*.451f,-.761f,-1.17f},{s*width*.451f,-.23f,-.136f},.076f,trim,4);
                        }
                    }
                }
                Paint trim=tone>.35f?apricot:flint;
                for(float s:{-1.f,1.f})
                    box({s*(span*.5f-.49f),h*.5f,.191f},{.687f,h,.517f},0,body.tint(.857f));
                box({0,h-.947f,.33f},{span+.628f,.246f,.619f},0,trim);
                if(floors>4)box({0,pitch*2,.24f},{span+.284f,.274f,.43f},0,trim);
                if(tone<.31f)continue;
                for(int j=0;j<n;j++)
                    box({step*(j+.5f-.5f*n),h-.716f,.419f},{.364f,.714f,.771f},0,trim);
            }
        }
    }
    void stack(V p,float h){
        box(p+Y*h*.5f,{1.53f,h,1.147f},0,masonry);
        box(p+Y*h,{1.81f,.242f,1.449f},0,concrete);
        for(float s:{-1.f,1.f})cylinder(p+Y*h+X*.36f*s,.23f,.89f,cedar,7);
    }
    void mechanical(float h,float w,float d,int style,float key,bool landmark){
        float season=key*1.73f-floorf(key*1.73f);
        Scope at(g,Frame{{0,h+.242f,0}});
        if(style==1){
            float radius=.28f*w;
            float y=std::min(h*.28f,std::min(w,d)*1.147f)*.33f;
            for(int i=0;i<4;i++){
                Scope side(g,Frame{}.turn(Y,.5f*pi*i));
                box({0,y*.5f,radius},{2.05f*radius,y,.791f},0,slate);
                for(int j=-3;j<=3;j++){
                    float x=radius*j*.319f;
                    box({x,y*.474f,radius+.176f},{.216f,y+.863f,.822f},0,coping);
                    if(j==3)continue;
                    box({x+radius*.158f,y*.463f,radius+.419f},{radius*.207f,y*.593f,.171f},0,
                        landmark?lamp.tint(.314f):zinc);
                }
                box({0,y+.175f,radius},{2.247f*radius,.331f,1.496f},0,bronze);
            }
            return;
        }
        if(style>=2){
            if(style==2){
                for(int i=0;i<4;i++){
                    Scope side(g,Frame{}.turn(Y,.5f*pi*i));
                    float span=i%2?d:w,depth=i%2?w:d;
                    float height=.245f*std::min(w,d);
                    for(int j=0;j<6;++j)
                        box({0,height*(.134f+.131f*j),depth*.319f},{span*.668f,.29f,.823f},0,j%2?blueRoof:zinc);
                    for(float s:{-1.f,1.f})
                        box({s*span*.319f,height*.5f,depth*.319f},{.914f,height+.416f,1.087f},0,alloy);
                    box({0,height,depth*.317f},{span*.719f,.473f,1.376f},0,blueStone);
                }
                // The mast beacons stand above the rooftop machine room.
                float y=.245f*std::min(w,d);
                for(int i=-1;i<=1;i++){
                    V p={w*.142f*i,y,0};
                    cylinder(p,1.47f,1.619f,flint,10);
                    cylinder(p+Y*1.582f,1.68f,.331f,green,10);
                }
            }else{
                for(int j=-1;j<2;j++){
                    V p={j*2.716f,0,d*.352f};
                    box(p+Y*.854f,{2.298f,1.743f,2.174f},0,alloy);
                    cylinder(p+Y*1.731f,.89f,.417f,dark,8);
                }
                if(landmark){
                    V q={.179f*w,0,.052f*d};
                    float y=.153f*std::min(w,d);
                    g.rod(q+Y*y,q+Y*13,.216f,zinc,6);
                    for(float v:{7.634f,9.291f}){
                        for(float s:{-1.f,1.f}){
                            V p=q+Y*v+.486f*X*s;
                            g.rod(p,p+Y*1.31f,.241f,flint,6);
                            g.rod(q+Y*v,p,.128f,wire,6);
                        }
                    }
                    g.oval(q+Y*13,vec(.286f),lamp,7,4);
                }
            }
            return;
        }
        stack({.371f*w,0,.417f*d},1.542f+season*2.533f);
        if(season>.65f)stack({-.385f*w,0,.396f*d},2.47f);
        for(float x:{-.241f,.107f}){
            Scope attic(g,Frame{{w*x,0,.339f*d}});
            if(h<21&&season<.326f){
                box({0,.487f,0},{4.38f,.921f,2.679f},0,flint);
                for(float s:{-1.f,1.f}){
                    Scope pitch(g,Frame{{0,1.276f,s*.69f}}.turn(X,s*.536f));
                    box({},{4.681f,.146f,1.671f},0,blueRoof);
                    for(int n=-1;n<=1;n++)
                        box({n*1.276f,.111f,0},{1.14f,.068f,1.429f},0,zinc);
                }
            }else{
                cylinder({},.631f,1.419f,zinc,7);
                cylinder(Y*1.224f,.869f,.343f,slate,7);
            }
        }
    }
};
} // namespace jf::curtain
