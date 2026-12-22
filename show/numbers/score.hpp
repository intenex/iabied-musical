#pragma once
// The song's clock: beats, sections and the time of every sung word, and each voice's mouth.
// Written by song.mts from the same aligned lyrics the subtitles use. Cue by words, never by bare seconds.
#include "performance.hpp"
#include <sstream>

namespace jf::numbers {
struct Lips {
    float on=0,c[12]{}; // jaw close press pucker funnel tuck stretch lift lower side tongue th
};
struct Score {
    struct Word {float t0,t1;string text;};
    struct Line {float t0,t1;int voice;string section,text;};
    struct Section {float t0,t1;string id;};
    string id;
    float duration=0,bpm=120;
    vector<string> voices;
    vector<Word> words;
    vector<Line> lines;
    vector<Section> sections;
    vector<float> beats,bars;
    vector<vector<Lips>> mouths;

    explicit Score(const string& name):id(name){
        std::ifstream in("out/numbers/"+name+".words");
        if(!in)throw std::runtime_error("Run: npx tsx show/numbers/song.mts "+name);
        string row;
        while(std::getline(in,row)){
            std::istringstream s(row);
            string kind;std::getline(s,kind,'\t');
            auto text=[&]{string v;std::getline(s,v,'\t');return v;};
            auto num=[&]{return float(atof(text().c_str()));};
            if(kind=="song"){
                text();duration=num();bpm=num();
                std::istringstream v(text());string one;
                while(std::getline(v,one,','))voices.push_back(one);
            }else if(kind=="section"){float a=num(),b=num();sections.push_back({a,b,text()});}
            else if(kind=="beat")beats.push_back(num());
            else if(kind=="bar")bars.push_back(num());
            else if(kind=="line"){float a=num(),b=num();int v=int(num());string sec=text();lines.push_back({a,b,v,sec,text()});}
            else if(kind=="word"){float a=num(),b=num();words.push_back({a,b,text()});}
        }
        std::ifstream f("out/numbers/"+name+".lips",std::ios::binary|std::ios::ate);
        size_t n=size_t(f.tellg())/4;f.seekg(0);
        vector<float> raw(n);f.read(reinterpret_cast<char*>(raw.data()),n*4);
        if(!f||n<5||raw[0]!=1907||int(raw[4])!=int(voices.size()))throw std::runtime_error("Bad lips file for "+name);
        int frames=int(raw[3]);
        const float* p=raw.data()+5;
        mouths.resize(voices.size());
        for(auto& m:mouths){
            m.resize(frames);
            for(auto& l:m){l.on=*p++;for(float& c:l.c)c=*p++;}
        }
    }
    // The clock keeps words in lower case without punctuation ("selfcopying"); a cue may be written as it's sung.
    static string plain(const string& s){string o;for(char c:s)if(isalnum((unsigned char)c)||c==' '||c=='\''||(c&0x80))o+=char(tolower((unsigned char)c));return o;}
    // When a word is first sung after `from`. A phrase finds the first word of the match.
    float at(const string& phrase,float from=0)const{
        vector<string> want;
        std::istringstream s(plain(phrase));string w;while(s>>w)want.push_back(w);
        for(size_t i=0;i+want.size()<=words.size();i++){
            if(words[i].t0<from-.02f)continue;
            size_t k=0;while(k<want.size()&&words[i+k].text==want[k])k++;
            if(k==want.size())return words[i].t0;
        }
        throw std::runtime_error("No sung \""+phrase+"\" after "+std::to_string(from));
    }
    float end(const string& phrase,float from=0)const{
        float t=at(phrase,from);
        std::istringstream s(plain(phrase));string w;int n=0;while(s>>w)n++;
        for(size_t i=0;i<words.size();i++)if(words[i].t0==t)return words[i+n-1].t1;
        return t;
    }
    const Section& section(const string& name)const{
        for(auto& s:sections)if(s.id==name)return s;
        throw std::runtime_error("No section "+name);
    }
    // Beats since the start, with the part of the beat after the point.
    float beat(float t)const{
        if(beats.size()<2)return t*bpm/60;
        auto it=std::upper_bound(beats.begin(),beats.end(),t);
        int i=std::clamp(int(it-beats.begin())-1,0,int(beats.size())-2);
        return i+(t-beats[i])/(beats[i+1]-beats[i]);
    }
    float time(float beat)const{
        int i=std::clamp(int(floorf(beat)),0,int(beats.size())-2);
        return beats[i]+(beat-i)*(beats[i+1]-beats[i]);
    }
    int voice(const string& name)const{
        for(size_t i=0;i<voices.size();i++)if(voices[i]==name)return int(i);
        return -1;
    }
    Lips mouth(int voice,float t)const{
        if(voice<0||voice>=int(mouths.size()))return {};
        auto& m=mouths[voice];
        float f=std::clamp(t*30,0.f,float(m.size()-1));
        int i=std::min(int(f),int(m.size())-2);float u=f-i;
        Lips a;a.on=mix(m[i].on,m[i+1].on,u);
        for(int k=0;k<12;k++)a.c[k]=mix(m[i].c[k],m[i+1].c[k],u);
        return a;
    }
};
} // namespace jf::numbers
